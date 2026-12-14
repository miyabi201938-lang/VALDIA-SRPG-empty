'use strict';
// v021 research-only bridge: v016 pose offset -> v019 length projection.
// Never project the already displaced tail: that would apply the offset twice.
const {preserveTailLengths}=require('./hair_tail_length_v019');
const finite=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);
function projectDynamicsPose(reference, dynamicPose){
 if(!reference||!dynamicPose||!Array.isArray(reference.guides)||!Array.isArray(dynamicPose.guides)||!finite(dynamicPose.offset)||reference.guides.length!==dynamicPose.guides.length)throw Error('invalid pose');
 const guides=reference.guides.map((g,i)=>{
  const d=dynamicPose.guides[i];
  if(!d||g.id!==d.id||!Array.isArray(g.tail)||!Array.isArray(g.scalpToTie)||!finite(g.tieSlot))throw Error('guide mismatch');
  // Preserve source geometry; v019 works from the original rest tail.
  return {id:g.id,root:g.root.slice(),tieSlot:g.tieSlot.slice(),
   scalpToTie:g.scalpToTie.map(p=>p.slice()),
   tail:preserveTailLengths(g.tail,dynamicPose.offset)};
 });
 return {parent:'skull',offset:dynamicPose.offset.slice(),guides};
}
module.exports={projectDynamicsPose};
