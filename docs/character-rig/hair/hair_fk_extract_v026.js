'use strict';
// v026: read-only FK frame extraction contract. No guessed bone aliases or geometry.
const finite3=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);
function extractFKFrame(frame, mapping) {
 if(!frame||!frame.nodes||typeof frame.nodes!=='object'||!mapping||typeof mapping!=='object')throw Error('invalid frame/mapping');
 const required=['skull','neck','leftShoulder','rightShoulder','cape'];
 const names=required.map(k=>{if(typeof mapping[k]!=='string'||!mapping[k])throw Error('missing mapping '+k);return mapping[k]});
 if(new Set(names).size!==names.length)throw Error('duplicate mapping');
 const poses={};
 for(let i=0;i<required.length;i++){
  const key=required[i], node=frame.nodes[names[i]];
  if(!node||!finite3(node.translation)||!Array.isArray(node.rotation)||node.rotation.length!==3||!node.rotation.every(finite3))throw Error('missing/invalid FK '+key);
  const R=node.rotation;
  for(let a=0;a<3;a++)for(let b=0;b<3;b++){
   const dot=R[a].reduce((s,v,k)=>s+v*R[b][k],0);
   if(Math.abs(dot-(a===b?1:0))>1e-5)throw Error('nonrigid FK '+key);
  }
  const det=R[0][0]*(R[1][1]*R[2][2]-R[1][2]*R[2][1])-R[0][1]*(R[1][0]*R[2][2]-R[1][2]*R[2][0])+R[0][2]*(R[1][0]*R[2][1]-R[1][1]*R[2][0]);
  if(Math.abs(det-1)>1e-5)throw Error('reflected FK '+key);
  poses[key]={translation:[...node.translation],rotation:R.map(r=>[...r])};
 }
 if(!Number.isFinite(frame.time))throw Error('invalid time');
 return {time:frame.time,skullPose:poses.skull,bodyPoses:{neck:poses.neck,leftShoulder:poses.leftShoulder,rightShoulder:poses.rightShoulder,cape:poses.cape}};
}
module.exports={extractFKFrame};
