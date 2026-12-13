'use strict';
// v008: neck proxy in actual skull-local skeleton coordinates. All radii provisional.
// The scalp sphere and neck capsule are two overlapping anatomical approximations.
// A neck hit is counted only in the portion outside the scalp volume; this is a
// region classification, not a physical collision solver.
const {safePonytail}=require('./hair_safe_route_v006');
const sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),norm=a=>Math.hypot(...a);
function pointSegment(p,a,b){const ab=sub(b,a),den=dot(ab,ab);if(den<=1e-12)throw Error('degenerate segment');const t=Math.max(0,Math.min(1,dot(sub(p,a),ab)/den));return norm(sub(p,a.map((x,i)=>x+t*ab[i])));}
function check(model,chain,{headRadius=90,neckRadius=22,step=0.25,epsilon=1e-7}={}){
 if(!chain||!Array.isArray(chain.nodes)||!Array.isArray(model?.guides)||!Number.isFinite(headRadius)||headRadius<=0||!Number.isFinite(neckRadius)||neckRadius<=0||!Number.isFinite(step)||step<=0||step>1||epsilon<0)throw Error('invalid inputs');
 const n=Object.fromEntries(chain.nodes.map(x=>[x.id,x]));
 for(const id of ['skull','cervical.C1','cervical.C3','cervical.C7'])if(!Array.isArray(n[id]?.pivot)||n[id].pivot.length!==3||!n[id].pivot.every(Number.isFinite))throw Error('missing pivot '+id);
 const origin=n.skull.pivot,local=id=>sub(n[id].pivot,origin),A=local('cervical.C1'),B=local('cervical.C7');
 const records=[];let raw=0,exclusive=0,masked=0,rootOverlap=0,samples=0,segments=0;
 for(const g of model.guides){
  const pts=g.scalpToTie.concat(g.tail.slice(1));let rawHits=0,outsideHits=0,insideHits=0;
  if(pointSegment(g.root,A,B)<neckRadius-epsilon)rootOverlap++;
  for(let j=1;j<pts.length;j++){
   segments++;const p=pts[j-1],q=pts[j],length=norm(sub(q,p)),count=Math.max(1,Math.ceil(length/step));let rawHit=false,outsideHit=false,insideHit=false;
   for(let k=0;k<=count;k++){samples++;const t=k/count,v=p.map((x,i)=>x+(q[i]-x)*t);if(pointSegment(v,A,B)<neckRadius-epsilon){rawHit=true;if(norm(v)>=headRadius-epsilon)outsideHit=true;else insideHit=true}}
   if(rawHit){raw++;rawHits++}if(outsideHit){exclusive++;outsideHits++}if(insideHit&&!outsideHit){masked++;insideHits++}
  }
  records.push({id:g.id,rawHits,outsideHits,insideOnlyHits:insideHits});
 }
 return {guides:model.guides.length,segments,samples,rawCapsuleHitSegments:raw,headExclusiveNeckHitSegments:exclusive,insideHeadOnlySegments:masked,rootOverlaps:rootOverlap,neckA:A,neckB:B,headRadius,neckRadius,step,records,measured:false,visualApproved:false,interpretation:'head-exclusive masking distinguishes overlapping proxies; not a proof of no real neck collisions'};
}
module.exports={check,pointSegment};