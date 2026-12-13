'use strict';
// v011 diagnostic only. Geometry is schematic, not anatomical measurement.
const {roots}=require('./hair_root_v001');
const {correctedPonytail}=require('./hair_corrected_route_v010');
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const len=a=>Math.hypot(...a);
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
function audit({radius=90}={}){
 if(!Number.isFinite(radius)||radius<=0)throw Error('invalid radius');
 const original=roots(), model=correctedPonytail({radius});
 const byId=new Map(original.map(r=>[r.id,r]));
 let maxTangentError=0, minFirstOutward=Infinity, maxRootMismatch=0;
 const rings={};const samples=[];
 for(const g of model.guides){
  const source=byId.get(g.id);if(!source)throw Error('missing source');
  // v001 was +Y superior; skull local is +Y inferior.
  const p=[source.root[0]*radius,-source.root[1]*radius,source.root[2]*radius];
  const d=[source.direction[0],-source.direction[1],source.direction[2]];
  const n=p.map(x=>x/len(p));
  const tangentError=Math.abs(dot(n,d));
  const first=sub(g.scalpToTie[1],g.root);
  const outward=dot(first,n);
  maxTangentError=Math.max(maxTangentError,tangentError);
  minFirstOutward=Math.min(minFirstOutward,outward);
  maxRootMismatch=Math.max(maxRootMismatch,len(sub(p,g.root)));
  const ring=g.id.split('_')[0];rings[ring]=(rings[ring]||0)+1;
  samples.push({id:g.id,y:g.root[1],azimuth:Math.atan2(g.root[2],g.root[0]),tangentError,firstOutward:outward});
 }
 const upper=samples.filter(s=>s.y<0).length;
 // A true frontal/temporal/nape hairline cannot be inferred from the spherical cap.
 const status={version:11,measured:false,visualApproved:false,guideCount:samples.length,
  upperHemisphereRoots:upper,rings,maxTangentError,minFirstOutward,maxRootMismatch,
  whorlPositionKnown:false,frontalHairlineKnown:false,temporalHairlineKnown:false,napeHairlineKnown:false,
  note:'Y-axis corrected direction diagnostic; no real hairline or whorl placement inferred.'};
 return status;
}
if(require.main===module)console.log(JSON.stringify(audit(),null,2));
module.exports={audit};
