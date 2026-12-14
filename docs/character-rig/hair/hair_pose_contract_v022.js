'use strict';
// v022 research-only validation of the v016 -> v021 pose contract.
// Reject stale, mismatched or externally edited dynamic tails before projection.
const {projectDynamicsPose}=require('./hair_tail_length_bridge_v021');
const finite=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);
function projectVerifiedDynamicsPose(reference,pose,{tolerance=1e-8}={}){
 if(!Number.isFinite(tolerance)||tolerance<0||!reference||!pose||
    reference.parent!=='skull'||pose.parent!=='skull'||!finite(pose.offset)||
    !Array.isArray(reference.guides)||!Array.isArray(pose.guides)||
    reference.guides.length!==pose.guides.length)throw Error('invalid pose contract');
 const ids=new Set();
 for(let i=0;i<reference.guides.length;i++){
  const a=reference.guides[i],b=pose.guides[i];
  if(!a||!b||typeof a.id!=='string'||ids.has(a.id)||a.id!==b.id||
     !Array.isArray(a.tail)||a.tail.length<2||!Array.isArray(b.tail)||
     b.tail.length!==a.tail.length||!a.tail.every(finite)||!b.tail.every(finite)||
     !finite(a.root)||!finite(b.root)||!finite(a.tieSlot)||!finite(b.tieSlot)||
     !Array.isArray(a.scalpToTie)||!Array.isArray(b.scalpToTie)||
     a.scalpToTie.length!==b.scalpToTie.length)throw Error('guide contract mismatch');
  ids.add(a.id);
  const same=(x,y)=>x.every((v,k)=>Math.abs(v-y[k])<=tolerance);
  if(!same(a.root,b.root)||!same(a.tieSlot,b.tieSlot)||
     a.scalpToTie.some((p,j)=>!finite(p)||!finite(b.scalpToTie[j])||!same(p,b.scalpToTie[j])))throw Error('fixed guide drift');
  const last=a.tail.length-1;
  for(let j=0;j<=last;j++){
   const t=j/last,expected=a.tail[j].map((v,k)=>v+pose.offset[k]*t*t);
   if(!same(expected,b.tail[j]))throw Error('dynamics tail mismatch');
  }
 }
 return projectDynamicsPose(reference,pose);
}
module.exports={projectVerifiedDynamicsPose};
