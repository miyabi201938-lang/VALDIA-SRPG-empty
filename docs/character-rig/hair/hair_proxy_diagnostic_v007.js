'use strict';
// v007: distinguish impossible fixed-root/proxy overlaps from repairable curve crossings.
// All dimensions are provisional; no scalp roots are moved.
const {safePonytail}=require('./hair_safe_route_v006');
const {audit,segmentSegmentDistance}=require('./hair_collision_v005');
const V=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),len=a=>Math.hypot(...a);
function closest(p,a,b){const v=V(b,a),d=dot(v,v);if(!(d>0))throw Error('degenerate neck proxy');const t=Math.max(0,Math.min(1,dot(V(p,a),v)/d)),q=a.map((x,i)=>x+t*v[i]);return {t,clearance:len(V(p,q))};}
function classify(model=safePonytail(),{neckA=[0,65,-10],neckB=[0,145,-10],neckRadius=34,epsilon=1e-7}={}){
 if(!Array.isArray(model?.guides)||!model.guides.length||![...neckA,...neckB,neckRadius,epsilon].every(Number.isFinite)||neckRadius<=0||epsilon<0)throw Error('invalid diagnostic');
 const fixed=[],free=[],rows=[];let segments=0,penetrating=0;
 for(const g of model.guides){
  const root=closest(g.root,neckA,neckB),rootOverlap=root.clearance<neckRadius-epsilon;
  if(rootOverlap)fixed.push(g.id);
  const pts=g.scalpToTie.concat(g.tail.slice(1));let hits=0,first=0,nonRoot=0;
  for(let i=1;i<pts.length;i++){segments++;const d=segmentSegmentDistance(pts[i-1],pts[i],neckA,neckB)-neckRadius;if(d< -epsilon){penetrating++;hits++;if(i===1)first++;else nonRoot++;}}
  if(nonRoot)free.push(g.id);
  rows.push({id:g.id,rootClearance:root.clearance-neckRadius,rootCapsuleT:root.t,rootOverlap,intersectingSegments:hits,firstSegmentHits:first,nonRootSegmentHits:nonRoot});
 }
 return {guideCount:rows.length,segments,penetrating,fixedRootOverlaps:fixed.length,firstSegmentHits:rows.reduce((s,x)=>s+x.firstSegmentHits,0),nonRootSegmentHits:rows.reduce((s,x)=>s+x.nonRootSegmentHits,0),fixedRootIds:fixed,nonRootIds:free,minRootClearance:Math.min(...rows.map(x=>x.rootClearance)),rows,classification:'root overlaps cannot be solved by path-only edits; other crossings may be path/proxy dependent',measured:false,visualApproved:false};
}
module.exports={classify,closest};